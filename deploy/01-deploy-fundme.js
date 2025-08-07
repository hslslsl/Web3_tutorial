// function deployFunction(){
//     console.log("This is a deloy function")
// }

const { network } = require("hardhat")
const { developmentChains } = require("../helper-hardhat-config")
const { networkConfig } = require("../helper-hardhat-config")
const { LOCK_TIME } = require("../helper-hardhat-config")
const { CONFIRMATIONS } = require("../helper-hardhat-config")


// //匿名函数
// module.exports = async(hre) => {
//     const getNamedAccounts = hre.getNamedAccounts
//     const deployments = hre.deployments
//     console.log("This is a deloy function")
// }

//上面的简单写法
module.exports = async({getNamedAccounts, deployments}) => {
    const firstAccount = (await getNamedAccounts()).firstAccount
    const deploy = deployments.deploy

    let dataFeedAddr
    let confirmations

    if(developmentChains.includes(network.name)){  //本地运行环境
        const MockV3Aggregator = await deployments.get("MockV3Aggregator")
        dataFeedAddr = MockV3Aggregator.address
        confirmations = 0
    }else{
        dataFeedAddr = networkConfig[network.config.chainId].ethUsdDataFeed
        confirmations = CONFIRMATIONS
    }

    const fundMe = await deploy("FundMe", {
        from: firstAccount,
        args: [LOCK_TIME,dataFeedAddr],
        log: true,
        waitConfirmations: confirmations,
        value: 0
    })

    //remve deployments directory or add --reset flag if you redeploy contract

    if(hre.network.config.chainId == 11155111 && process.env.ETHERSCAN_API_KEY){
        await hre.run("verify:verify", {
            address: fundMe.address,
            constructorArguments: [LOCK_TIME,dataFeedAddr],
        });
    }else {
        console.log("Network is not Sepolia, verification skipped...")
    }
}

module.exports.tags = ["all", "fundeme"]